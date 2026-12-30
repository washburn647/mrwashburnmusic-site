/* A tune in Notation Station: what one is, and every change the editor makes to it. Pure (no
   page, no sound), so the tests and later a public page use it too.

   A tune:
     { title, subtitle?, composer, lyricist?, arranger?, rights? (whose copyright it is), key (sharps, or minus flats), mode, time: [beats, unit], tempo (beats a
       minute, a beat being beatOf()), pickup (ticks, 0 for none), measures, clef? (one of CLEFS,
       treble when there's none), name? (the staff's), lines?, below? (what's under the music: more
       verses, where it's from) }
     and what it sounds like: sound? (the staff's: one of SOUNDS, a piano when there's none), level?
       (how loud it is, out of 100), swing? (1 a little, 2 a lot), and who plays along from the chord
       symbols: chordsBy? (one of PLAYERS, or 'none'; a guitar unless it says), chordsLevel?,
       chordsStyle? (one of STYLES, backing.js) and chordsTwice? (in double time)
     and rhythm? (only its rhythm is shown, on one line, and tapped on hit?, one of HITS: the notes
       keep their pitches, for when it isn't), and sticks? (its notes are drawn as sticks, with no heads). On a staff whose clef is 'drums' a note is one of KIT's
       (sounds.js), n where it is and a how it's played; or of BODY's, when its kit? is 'body'
     and round? ({ n, by, times }: it's sung as one, by n voices, round.js)
     and how many measures go on a line: per? (4, unless it says)
     and what's shown for whoever is learning to read it (names.js): names? (one of NAMES, under every
       note), colors? (each note in its own); numerals? (its chords by the steps of the key they're on, numbers.js);
       shapes? (their shapes on an instrument, over the music, chords.js); and tab? (what's under the staff for a guitar or the like, tab.js), strung?
       (the instrument and tuning its notes were put on strings of), or holes? (whose fingerings, holes.js)
   A measure: { ev, chords: [{ t, name }], rs?, re? (repeat starts, ends), x? (with re: how many times it's played, when
       that's more than two), end? (it's in an ending: the times through that's for, 1, 2, or 123 for the first three),
       len? (its own length, when it isn't the time signature's), cont? (the second half of a
       measure split in two at a repeat), lines? }
     and what form.js puts on one: sec? (the section that starts on it: 'A'), sign? ('segno' or
       'coda', where it starts), nl? (it starts a new line), jump? ('dc', 'ds', 'fine' or 'to', where
       it ends), dbl? (it ends with a double bar), texts?: [{ t, text, v? }] (words over a staff, v being its first line when it
       isn't the top one).
     clefs?: [{ t, clef, v? }] (its staff is in another clef from there on, till the next of these; v as for the words).
     From a measure on, till the next that says so, there can be another time?, tempo?, or key? and
       mode?. The first has none: the tune's are its own.
   ev is the first line of music. A tune with more staves, or a second voice on one, has more lines
   (staves.js): its lines says what each is, { clef?, name?, sound?, level?, tab?, strung?, holes?, sticks?, rhythm?,
   hit?, brace? } for a staff (brace: joined to the one above, as a piano's are, and sharing its sound) or { voice: 2 } for a
   second voice on the staff before it, and each measure's lines has their events, in the same
   order. What changes the notes takes one line, which line() gives as if it were a tune by itself;
   what changes measures takes the tune.
   An event, a note or a rest: { len, d, dots, p, tie?, tup?, full? }
     len: ticks (Q a quarter note); d: the note's own value without its dot; p: its pitches (none:
     a rest), each { n, a }: n counts lines and spaces (C4 is 28), a is -2..2 (flats, sharps);
     tie: held into the next note; tup: 's', 'm' or 'e', the start, middle or end of a triplet, or of
     another group like it, which starts with how many are in the time of how many ('5:4'); its
     notes are as long as they're written, so much faster (len is to the nearest tick);
     full: a rest for the whole measure.
     What else a note can carry (marks.js puts it there): marks: ['staccato', …]; slur: slurred
     into the next one ('s': a new slur starts on it, though another reaches it); slide: it slides
     into the next one, which is another pitch; dyn: 'mf';
     hair: '<' or '>', louder or softer over it; ly: its syllable in each verse, { t, to?, nl? }, to
     being '-' (the word goes on) or '_' (held over the notes after), and nl when a line of the
     words starts there, in a verse where he has said where they all do (song.js); grace: pitches before it;
     fing: the finger for each pitch, from the lowest ('' where there's none); str: the string he
     put it on, 1 the tab's top line (0 where that's worked out, tab.js); beam: 'join' when it's beamed to the one before
     where it wouldn't be, or 'part' when it isn't where it would (beams.js).
   A measure's events always fill it exactly, so writing a note takes the place of what was
   there, and what's left over becomes rests. A place in a tune is { m, i }: measure, event. */

import { DRUMS, drumsOn, inKit } from './sounds.js';

export const Q = 48;
export const TIMES = ['2/4', '3/4', '4/4', '2/2', '6/8', '9/8', '12/8', '3/8', '5/4', '6/4', '7/8'];
/** A time signature as it's typed: 3/4, 34, 12 8 or C; or null when it isn't one. */
export function timeFrom(text) {
  const x = text.trim(), [, beats, unit] = /^(\d\d?)[\s/]*(2|4|8|16)$/.exec({ c: '4/4', 'c|': '2/2' }[x.toLowerCase()] || x) || [];
  return Number(beats) >= 1 && beats <= 24 ? [Number(beats), Number(unit)] : null;
}
export const VALUES = [192, 96, 48, 24, 12, 6];
export const VALUE_NAMES = { 192: 'whole', 96: 'half', 48: 'quarter', 24: 'eighth', 12: '16th', 6: '32nd' };
export const MODES = { major: 0, minor: 3, dorian: 2, mixolydian: 1 };   // how many fewer sharps than its major
/* Each clef: what it's called, how MusicXML has it, and the line or space of its top line. A drum set's
   says only that there are no notes to name. */
export const CLEFS = {
  treble: { name: 'Treble', sign: 'G', line: 2, top: 38 }, bass: { name: 'Bass', sign: 'F', line: 4, top: 26 },
  alto: { name: 'Alto', sign: 'C', line: 3, top: 32 }, tenor: { name: 'Tenor', sign: 'C', line: 4, top: 30 },
  treble8: { name: 'Treble, octave down', sign: 'G', line: 2, octave: -1, top: 31 }, bass8: { name: 'Bass, octave down', sign: 'F', line: 4, octave: -1, top: 19 },
  drums: { name: 'Drum set', sign: 'percussion', top: 38 },
};
/** The clef for what's written in one and sounds an octave lower, as a guitar and a double bass do. */
export const DOWN = { treble: 'treble8', bass: 'bass8' };
/** How many measures go on a line, when that many fit; and how many he can choose. */
export const perLine = (tune) => tune.per || 4;
export const PER = [1, 2, 3, 4, 5, 6, 8];
/** How much there can be under the music, in characters. */
export const MOST_BELOW = 4000;
export const onDrums = (tune) => tune.clef === 'drums';
/** "Treble clef", "Bass clef, octave down". */
export const clefName = (clef) => CLEFS[clef].name.replace(/^\w+/, '$& clef');
/** The top line of a tune's staff, and the lowest and highest a note goes (in treble clef, F3 to C7), or in any of the
    clefs it changes to. */
export const topOf = (tune) => CLEFS[tune.clef || 'treble'].top;
export function range(tune) {
  if (onDrums(tune)) { const all = drumsOn(tune.kit); return [all.at(-1).n, all[0].n]; }
  const head = headOf(tune, tune.v || 0), tops = [topOf(tune)];
  for (const { clefs } of tune.measures || []) if (clefs) for (const { clef, v = 0 } of clefs) if (v === head) tops.push(CLEFS[clef].top);
  return [Math.min(...tops) - 14, Math.max(...tops) + 11];
}
/** Is there a place for a line or space on it? fitting() is for asking about a lot of them. */
export function fitting(tune) { const [low, high] = range(tune); return onDrums(tune) ? (n) => drumsOn(tune.kit).some((x) => x.n === n) : (n) => n >= low && n <= high; }
export const within = (tune, n) => fitting(tune)(n);
/** The one of them that a pitch (as midi) is; and of a staff's (drumsOn), the one nearest a line or space, played as usual. */
export const drumAt = (key) => DRUMS.find((x) => midi(x) === key);
export const drumNear = (n, drums) => { const { n: at, a } = drums.reduce((x, y) => (Math.abs(y.n - n) < Math.abs(x.n - n) ? y : x)); return { n: at, a }; };
/* The lines and spaces of a staff that have one, from the top. */
const placed = (tune) => [...new Set(drumsOn(tune.kit).map((x) => x.n))];
/** How many drums up it is from one's line or space to another's; and the one so many up, or null. */
export const drumsFrom = (tune, n, to) => { const on = placed(tune); return on.indexOf(n) - on.indexOf(to); };
const drumBy = (tune, { n }, by) => { const on = placed(tune), to = on[on.indexOf(n) - by]; return to ? drumNear(to, drumsOn(tune.kit)) : null; };
/* The octaves (in lines and spaces) that bring these within a staff's range, the fewest that do. */
const octaves = (list, top) => [0, -7, 7, -14, 14, -21, 21].find((k) => list.every(({ n }) => n + k >= top - 14 && n + k <= top + 11));
const STEP_PC = [0, 2, 4, 5, 7, 9, 11];
const TONICS = ['C♭', 'G♭', 'D♭', 'A♭', 'E♭', 'B♭', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'A♯'];
/** A key signature's tonic in a mode ("D"), and with it ("D major"). */
export const tonic = (key, mode) => TONICS[key + 7 + MODES[mode]];
export const keyName = (key, mode) => `${tonic(key, mode)} ${mode}`;
const FIFTHS_ORDER = [3, 0, 4, 1, 5, 2, 6];   // F C G D A E B

/* ---- What's in force in a measure (the first, when none's said) ---- */

const inForce = (tune, m, what) => { for (; m > 0; m--) if (tune.measures[m]?.[what] !== undefined) return tune.measures[m][what]; return tune[what]; };
export const timeAt = (tune, m = 0) => inForce(tune, m, 'time');
export const keyAt = (tune, m = 0) => inForce(tune, m, 'key');
export const modeAt = (tune, m = 0) => inForce(tune, m, 'mode');
/** A whole measure's length, and this measure's. */
export const full = (tune, m = 0) => { const [beats, unit] = timeAt(tune, m); return beats * (4 * Q / unit); };
export const cap = (tune, m) => tune.measures[m].len || full(tune, m);
export const compound = (tune, m = 0) => { const [beats, unit] = timeAt(tune, m); return unit === 8 && beats % 3 === 0; };
/* What the tempo counts: a dotted quarter in 6/8, a half in 2/2, otherwise a quarter. */
export const beatOf = (tune, m = 0) => (compound(tune, m) ? 72 : timeAt(tune, m)[1] === 2 ? 96 : Q);
/** How fast it goes: ticks a minute. That stays the same through a change of time signature (an
    eighth is as long), so only a tempo mark changes it. */
export function pace(tune, m = 0) {
  while (m > 0 && !tune.measures[m]?.tempo) m--;
  return (m > 0 ? tune.measures[m].tempo : tune.tempo) * beatOf(tune, m);
}
/** The tempo as it's counted in a measure. */
export const tempoAt = (tune, m = 0) => Math.round(pace(tune, m) / beatOf(tune, m));
export const isRest = (e) => !e.p.length;
/** Is it strummed, a slash, whatever chord is on? And has it no pitch to sing or play: that, or an x, which is clapped or said? */
export const strummed = (e) => !!e.marks?.includes('slash');
export const unpitched = (e) => !!e.marks?.some((x) => x === 'slash' || x === 'x');
/** The notes that go on from the event before one (tied), as midi. */
export const heldFrom = (before) => new Set(before?.tie ? before.p.map((x) => midi(x)) : []);
/* Every pitch of an event, its grace notes' too; and each of them changed by fn. */
const pitches = (e) => [...e.p, ...(e.grace || [])];
const repitched = (e, fn) => { e.p = e.p.map(fn); if (e.grace) e.grace = e.grace.map(fn); };
export const midi = ({ n, a }) => (Math.floor(n / 7) + 1) * 12 + STEP_PC[n % 7] + a;
export const keyAlter = (key, n) => {
  const at = FIFTHS_ORDER.indexOf(n % 7);
  return key > 0 && at < key ? 1 : key < 0 && 6 - at < -key ? -1 : 0;
};

/* ---- Lines ---- */

/** How many lines of music it has. */
export const count = (tune) => 1 + (tune.lines?.length || 0);
/** A measure's events in a line. */
export const evOf = (M, v) => (v ? M.lines[v - 1] : M.ev);
/** The line a staff begins with, from any line on it. */
export const headOf = (tune, v) => (v && tune.lines[v - 1].voice ? v - 1 : v);
/** Line v of a tune (0 the first) as a tune with only that line, to change its notes: the same
    measures, but each one's ev is the line's. v and whole say which line it is, and of what. */
export function line(tune, v) {
  if (!v) return tune;
  const bar = (M) => Object.create(M, { ev: { get: () => M.lines[v - 1], set: (ev) => { M.lines[v - 1] = ev; } } });
  const head = headOf(tune, v), { clef, rhythm, hit, sticks, kit } = head ? tune.lines[head - 1] : tune;
  return Object.create(tune, { v: { value: v }, whole: { value: tune }, clef: { value: clef }, rhythm: { value: rhythm }, hit: { value: hit }, sticks: { value: sticks }, kit: { value: kit }, bar: { value: bar }, measures: { value: tune.measures.map(bar) } });
}
/** The clef a staff is in at a time in a measure, from any line on it: the last it has changed to, or its own. */
export function clefAt(tune, v, m, t = 0) {
  const head = headOf(tune, v);
  for (let k = m; k >= 0; k--) { const x = tune.measures[k].clefs?.findLast((y) => (y.v || 0) === head && (k < m || y.t <= t)); if (x) return x.clef; }
  return ownClef(tune, head);
}
/* The one a staff's in to begin with, by its first line; and another for it. */
const ownClef = (tune, head) => (head ? tune.lines[head - 1] : tune.whole || tune).clef || 'treble';
function setOwn(tune, head, clef) { const on = head ? tune.lines[head - 1] : tune; if (clef === 'treble') delete on.clef; else on.clef = clef; }
/** All of them. */
export const every = (tune) => Array.from({ length: count(tune) }, (_, v) => line(tune, v));

const rest = (len) => ({ len, d: 0, dots: 0, p: [], full: true });
/* Nothing in it, not even a triplet of rests. */
export const silent = (ev) => ev.every((e) => isRest(e) && !e.tup);
const blank = (tune, len, own) => ({ ev: [rest(len)], chords: [], ...(tune.lines ? { lines: tune.lines.map(() => [rest(len)]) } : {}), ...(own ? { len } : {}) });
/* One more measure at the end, in every line. */
function grow(tune) {
  const whole = tune.whole || tune;
  whole.measures.push(blank(whole, full(whole, whole.measures.length - 1)));
  if (tune.whole) tune.measures.push(tune.bar(whole.measures.at(-1)));
}
export const isBlank = (M) => [M.ev, ...(M.lines || [])].every((ev) => ev.every(isRest)) && !M.chords.length && !M.texts;
/** The last measure with anything in it (both halves of it, if it's split): a finished tune leaves
    out the empty ones after it. */
export function lastUsed(tune) {
  let m = tune.measures.length - 1;
  while (m > 0 && isBlank(tune.measures[m]) && !['re', 'end', 'cont', 'jump'].some((k) => tune.measures[m][k])) m--;
  return m;
}

export function newTune({ title = '', time = [4, 4], key = 2, mode = 'major', tempo = 100, measures = 8, rhythm = false } = {}) {
  const tune = { title, composer: '', key, mode, time, tempo, pickup: 0, ...(rhythm ? { rhythm } : {}), measures: [] };
  for (let k = 0; k < measures; k++) grow(tune);
  return tune;
}

/* Where in a whole measure this one starts (a pickup, or a split measure's second half, starts late). */
export function phase(tune, m) {
  if (m === 0 && tune.pickup) return Math.max(0, full(tune) - tune.pickup);
  return tune.measures[m].cont && m > 0 ? cap(tune, m - 1) : 0;
}

/* When each event of a measure starts; and to the fraction of a tick, where a group's notes don't start on whole ones. */
export function starts(M) {
  let t = 0;
  return M.ev.map((e) => { const at = t; t += e.len; return at; });
}
export function moments(M) {
  let t = 0, from = 0, sum = 0, by = 0;
  return M.ev.map((e) => {
    if (groupStarts(e)) { const [a, b] = ratio(e); from = t; sum = 0; by = b / a; }
    const at = by ? from + sum * by : t;
    t += e.len; sum += written(e);
    if (e.tup === 'e') by = 0;
    return at;
  });
}
/** The event of a measure that's sounding at a time in it. */
export const indexAt = (M, t) => { const s = starts(M); let i = 0; while (i + 1 < s.length && s[i + 1] <= t) i++; return i; };

/* A length as one written note, plain or dotted, or null; and the longest there is no longer than one. */
export function valueOf(len) {
  for (const d of VALUES) {
    if (d === len) return { d, dots: 0 };
    if (d >= 12 && d * 1.5 === len) return { d, dots: 1 };
  }
  return null;
}
const within1 = (len) => valueOf(len) || { d: VALUES.find((d) => d <= len), dots: 0 };

/* A stretch of silence in measure m, from pos in a whole one, as rests that keep to the beat. */
export function restsFor(tune, m, pos, len) {
  const out = [], threes = compound(tune, m);
  while (len > 0) {
    let v = null;
    if (threes && pos % 72 === 0) v = len >= 144 && pos % 144 === 0 ? { d: 96, dots: 1 } : len >= 72 ? { d: 48, dots: 1 } : null;
    if (!v) {
      const room = threes ? Math.min(len, 72 - pos % 72) : len;
      const from = threes ? pos % 72 : pos;
      v = { d: VALUES.find((d) => d <= room && from % d === 0) || 6, dots: 0 };
    }
    const n = v.d * (v.dots ? 1.5 : 1);
    out.push({ len: n, ...v, p: [] });
    pos += n; len -= n;
  }
  return out;
}

/* ---- Triplets, and other groups like them ---- */

/** Does a group start on an event? */
export const groupStarts = (e) => !!e.tup && e.tup !== 'm' && e.tup !== 'e';
/** How many notes in the time of how many, from the event a group starts on: [3, 2] for a triplet. */
export const ratio = (e) => (e.tup === 's' ? [3, 2] : e.tup.split(':').map(Number));
/** Can there be one of so many in the time of so many? */
export const canGroup = ([a, b]) => [a, b].every(Number.isInteger) && a > 1 && a <= 64 && b > 0 && b <= 16 && a !== b && a <= 4 * b;
/** How long an event is as it's written, whatever it's in. */
export const written = (e) => e.d * (e.dots ? 1.5 : 1);
const inAll = (list) => list.reduce((sum, e) => sum + written(e), 0);
/** What a group of these is so many of (in the time of so many): a plain note, or 0 when it isn't whole. */
export const unitOf = (list, [a]) => (VALUES.includes(inAll(list) / a) ? inAll(list) / a : 0);
/** What each event of a measure is in: { of (so many in the time of so many), unit }, or null. */
export function groupsIn(M) {
  let now = null;
  return M.ev.map((e, i) => {
    if (groupStarts(e)) { const of = ratio(e); now = { of, unit: unitOf(M.ev.slice(i, group(M, i)[1] + 1), of) }; }
    return e.tup ? now : null;
  });
}
/** Events, two or more, as a group of a in the time of b. */
export function grouped(list, [a, b]) {
  let sum = 0, t = 0;
  return list.map((e, k) => {
    const to = Math.round((sum += written(e)) * b / a), len = to - t;
    t = to;
    return { ...e, len, tup: k === list.length - 1 ? 'e' : k ? 'm' : a === 3 && b === 2 ? 's' : `${a}:${b}` };
  });
}
/** They come and go whole: the first and last event of the group event i is in. */
export function group(M, i) {
  if (!M.ev[i]?.tup) return null;
  let a = i, b = i;
  while (a > 0 && !groupStarts(M.ev[a])) a--;
  while (b < M.ev.length - 1 && M.ev[b].tup !== 'e') b++;
  return [a, b];
}
/* What's in a group as plain notes, in the same time: each as long as the others, if that's how it was and they can be or there
   are few enough; or as long as it's written, as many as there's room for (there may be more, after it). */
function ungrouped(list, more = 0) {
  let left = list.reduce((sum, e) => sum + e.len, 0);
  const [, b] = ratio(list[0]), even = (list.length <= b || list.every((e) => written(e) === written(list[0]))) && valueOf(left / list.length), out = [];
  if (!even) left = Math.max(left, Math.min(left + more, inAll(list.slice(0, list.findLastIndex((e) => !isRest(e)) + 1))));
  for (const e of [...list, ...Array(8).fill({ d: 192, dots: 0, p: [] })]) {
    if (!left) break;
    const v = even || (written(e) <= left ? { d: e.d, dots: e.dots } : within1(left));
    out.push({ len: written(v), ...v, p: e.p, ...carried(e) });
    left -= written(v);
  }
  return out;
}
/* Writes something as long as it says at an event of a group, over what's there. What's left of the last thing it goes over is
   rests. False when there's no room before the group ends, or there would be nothing else in it. */
function layIn(M, i, one) {
  const [x, y] = group(M, i), size = written(one);
  let to = i, t = 0;
  while (to <= y && t < size) t += written(M.ev[to++]);
  if (t < size || (i === x && to > y && t === size)) return false;
  const rests = [];
  for (let left = t - size, at = inAll(M.ev.slice(x, i)) + size; left > 0;) {
    const d = VALUES.find((v) => v <= left && at % v === 0);
    rests.push({ d, dots: 0, p: [] });
    left -= d; at += d;
  }
  M.ev.splice(x, y - x + 1, ...grouped([...M.ev.slice(x, i), one, ...rests, ...M.ev.slice(to, y + 1)], ratio(M.ev[x])));
  return true;
}

/* Puts events in place of a..b (ticks) of a measure; rests make up for anything cut in two. */
function put(tune, m, a, b, list) {
  const M = tune.measures[m], s = starts(M), size = cap(tune, m), ph = phase(tune, m);
  let first = M.ev.length, last = -1;
  M.ev.forEach((e, i) => {
    if (s[i] >= b || s[i] + e.len <= a) return;
    const g = group(M, i) || [i, i];
    first = Math.min(first, g[0]); last = Math.max(last, g[1]);
  });
  if (last < 0) return;
  // The rests right after are made anew with what's left, so they keep to the beat.
  let end = s[last] + M.ev[last].len;
  if (end > b) while (last + 1 < M.ev.length && isRest(M.ev[last + 1]) && !M.ev[last + 1].tup) end = s[++last] + M.ev[last].len;
  M.ev.splice(first, last - first + 1, ...restsFor(tune, m, ph + s[first], a - s[first]), ...list, ...restsFor(tune, m, ph + b, end - b));
  if (silent(M.ev) && !list.length) M.ev = [rest(size)];
}

/* What a note carries besides its pitches and length, to go with it when it's written again, though a
   finger and a string only with the pitch they're for (p: its pitches now); and what of it goes on
   over the notes tied to it. */
const CARRIED = ['marks', 'slur', 'slide', 'dyn', 'hair', 'ly', 'grace', 'fing', 'str', 'beam'], EACH = { fing: '', str: 0 };
/* What joins it to the next note. */
const ONTO = ['tie', 'slur', 'slide'];
const alike = (p, q) => p.length === q.length && p.every((x, j) => midi(x) === midi(q[j]));
export const carried = (e, p = e.p) => structuredClone(Object.fromEntries(CARRIED.filter((k) => e[k] && (!(k in EACH) || alike(p, e.p))).map((k) => [k, e[k]])));
/* Its marks that are where it ends, and those that go on for as long as it does: what its head is like, and a tremolo. */
const HEAD = (mark) => ['x', 'slash', 'diamond', 'parens'].includes(mark);
const AT_END = (mark) => mark === 'breath-mark' || mark === 'caesura', ALONG = (mark) => mark.startsWith('tremolo') || HEAD(mark);
const having = (marks) => (marks?.length ? { marks } : {});
export const onward = (e) => ({ ...having(e.marks?.filter(ALONG)), ...(e.slur ? { slur: true } : {}), ...(e.hair ? { hair: e.hair } : {}) });
/* What each note has of what one carries, when a barline cuts it into several: first and last say which it is. */
function shared({ marks, ...more }, first, last) {
  if (first) return { ...having(last ? marks : marks?.filter((x) => !AT_END(x))), ...more };
  return { ...onward(more), ...having(marks?.filter((x) => ALONG(x) || (last && AT_END(x)))) };
}

/** Which pitches of a note go on to which of the next one's, when it slides or is slurred into it: [[j, k], …]. Each
    goes to the one in its place, or the top one to the top one when there are more of either; not those that stay. */
export function into(e, f) {
  if (!f || isRest(e) || isRest(f)) return [];
  const all = e.p.length === f.p.length ? e.p.map((_, j) => [j, j]) : [[e.p.length - 1, f.p.length - 1]];
  return all.filter(([j, k]) => midi(e.p[j]) !== midi(f.p[k]));
}

/* Takes some of its marks off a note. */
function unmark(e, which) { if (!e.marks?.some(which)) return; e.marks = e.marks.filter((x) => !which(x)); if (!e.marks.length) delete e.marks; }
/* A note is tied only into the same pitch, and slides only into another one, from where it ends if it's
   tied. A slur goes from one note to a later one, a rest has nothing to sing or play, a chord that's rolled is two
   notes or more, and there are no more fingers or strings than pitches. A note's head is the same all the way along it,
   and a drum has its own. */
export function tidy(tune) {
  const list = [];
  tune.measures.forEach((M, m) => M.ev.forEach((e, i) => {
    if (e.tie && !sameNext(tune, { m, i })) delete e.tie;
    if (e.slide) {
      const q = next(tune, { m, i }), f = q && at(tune, q);
      if (e.tie) f.slide = true;
      if (e.tie || onDrums(tune) || strummed(e) || strummed(f) || !into(e, f).length) delete e.slide;
    }
    if (isRest(e)) for (const k of ['marks', 'ly', 'grace']) delete e[k];
    if (e.p.length < 2) unmark(e, (x) => x === 'arpeggiate');
    if (onDrums(tune)) unmark(e, (x) => HEAD(x) && x !== 'parens');
    if (e.tie) { const f = at(tune, next(tune, { m, i })); unmark(f, HEAD); if (e.marks?.some(HEAD)) f.marks = [...(f.marks || []), ...e.marks.filter(HEAD)]; }
    if (e.beam && (!i || e.d >= Q || isRest(e) || isRest(M.ev[i - 1]) || M.ev[i - 1].d >= Q)) delete e.beam;
    for (const k in EACH) if (e[k]) { e[k].length = Math.min(e[k].length, e.p.length); while (e[k].length && !e[k].at(-1)) e[k].pop(); if (!e[k].length) delete e[k]; }
    list.push(e);
  }));
  for (let i = 0; i < list.length;) {
    if (!list[i].slur) { i++; continue; }
    let to = i + 1;
    while (list[to]?.slur === true) to++;
    let a = i, b = Math.min(to, list.length - 1);
    while (b > a && isRest(list[b])) delete list[--b].slur;
    while (a < b && isRest(list[a])) delete list[a++].slur;
    if (a === b) delete list[a].slur; else if (list[a].slur === 's' && !list[a - 1]?.slur) list[a].slur = true;
    i = to;
  }
}
const tidyAll = (tune) => every(tune).forEach(tidy);
export function next(tune, { m, i }) {
  if (i + 1 < tune.measures[m].ev.length) return { m, i: i + 1 };
  return m + 1 < tune.measures.length ? { m: m + 1, i: 0 } : null;
}
export function prev(tune, { m, i }) {
  if (i > 0) return { m, i: i - 1 };
  return m > 0 ? { m: m - 1, i: tune.measures[m - 1].ev.length - 1 } : null;
}
export const at = (tune, pos) => tune.measures[pos.m]?.ev[pos.i];
function sameNext(tune, pos) {
  const e = at(tune, pos), q = next(tune, pos), f = q && at(tune, q);
  return !!f && ((strummed(e) && strummed(f)) || e.p.some((x) => f.p.some((y) => midi(x) === midi(y))));
}

/** Writes a note (or a rest: no pitches) at a place, over what's there. One too long for its
    measure goes on into the next, tied. In a triplet it's as long as there's room for there, or else as
    what it goes over; one longer than all of the triplet, where that starts, goes over it (and so does
    any with over). more: what it carries.
    Returns { at: where it is, next: the place after it } (a new measure if the tune ran out). */
export function write(tune, pos, what, over = false) {
  const out = lay(tune, pos, what, over);
  tidy(tune);
  return out;
}
function lay(tune, pos, { d, dots = 0, p, ...more }, over) {
  const M = tune.measures[pos.m], e = M.ev[pos.i], g = !over && group(M, pos.i);
  const heads = p.map((x) => ({ n: x.n, a: x.a }));
  let left = d * (dots ? 1.5 : 1), t = starts(M)[pos.i], m = pos.m, end = null;
  if (g && (g[0] < pos.i || left < inAll(M.ev.slice(g[0], g[1] + 1)))) {
    if (!layIn(M, pos.i, { d, dots, p: heads, ...more })) layIn(M, pos.i, { d: e.d, dots: e.dots, p: heads, ...more });
    return { at: pos, next: after(tune, pos) };
  }
  while (left > 0) {
    if (m >= tune.measures.length) grow(tune);
    const take = Math.min(left, cap(tune, m) - t);
    const v = valueOf(take);
    const bits = v ? [{ len: take, ...v }] : restsFor(tune, m, phase(tune, m) + t, take);
    left -= take;
    const list = bits.map((x, k) => ({ len: x.len, d: x.d, dots: x.dots, p: heads.map((y) => ({ ...y })),
      ...(heads.length && (left > 0 || k < bits.length - 1) ? { tie: true } : {}), ...shared(more, !end && !k, !left && k === bits.length - 1) }));
    put(tune, m, t, t + take, list);
    end = { m, t: t + take };
    m++; t = 0;
  }
  const i = indexAt(tune.measures[end.m], end.t - 1);
  return { at: { ...pos, i: indexAt(tune.measures[pos.m], starts(tune.measures[pos.m])[pos.i]) }, next: after(tune, { m: end.m, i }) };
}
/* The place after this one, in a new measure when it was the tune's last. */
export function after(tune, pos) {
  const q = next(tune, pos);
  if (q) return q;
  grow(tune);
  return { m: tune.measures.length - 1, i: 0 };
}

/** Another length for a note or rest already there. Null when there can't be: a triplet stays as long as it is. */
export function setLength(tune, pos, d, dots = 0) {
  const e = at(tune, pos), tied = e.tie && d * (dots ? 1.5 : 1) === written(e);
  if (dots && d < 12) return null;
  if (e.tup) {
    if (!layIn(tune.measures[pos.m], pos.i, { d, dots, p: e.p, ...(tied ? { tie: true } : {}), ...carried(e) })) return null;
    tidy(tune);
    return { at: pos, next: after(tune, pos) };
  }
  const out = write(tune, pos, { d, dots, p: e.p, ...carried(e) });
  if (tied) at(tune, out.at).tie = true;
  tidy(tune);
  return out;
}

/** A note becomes a rest as long. */
export function erase(tune, { m, i }) {
  const M = tune.measures[m], e = M.ev[i];
  M.ev[i] = { len: e.len, d: e.d, dots: e.dots, p: [], ...(e.tup ? { tup: e.tup } : {}), ...(e.full ? { full: true } : {}), ...onward(e) };
  const g = group(M, i);
  // A triplet with no notes left is let go, as one rest.
  if (g && M.ev.slice(g[0], g[1] + 1).every(isRest)) {
    const s = starts(M), a = s[g[0]], b = s[g[1]] + M.ev[g[1]].len;
    put(tune, m, a, b, restsFor(tune, m, phase(tune, m) + a, b - a));
    i = g[0];
  }
  if (silent(M.ev)) { M.ev = [rest(cap(tune, m))]; i = 0; }
  tidy(tune);
  return { m, i };
}

/* So many of a note in the time of so many (of), over what's at a time in a measure; what's in list goes on the first of them.
   False when there's no room. */
function putGroup(tune, m, t, d, of, list) {
  const [a, b] = of;
  if (!canGroup(of) || t + b * d > cap(tune, m)) return false;
  put(tune, m, t, t + b * d, grouped(Array.from({ length: a }, (_, k) => ({ d, dots: 0, p: list[k]?.p || [], ...(list[k] ? carried(list[k]) : {}) })), of));
  tidy(tune);
  return true;
}
/** Three in the time of two, or so many in the time of so many (of), each as long as d, starting here; what was here stays as its
    first note. In a group already, back to plain notes. False when it doesn't fit in the measure. */
export function triplet(tune, pos, d, of = [3, 2]) {
  const M = tune.measures[pos.m], s = starts(M), g = group(M, pos.i);
  if (!g) return putGroup(tune, pos.m, s[pos.i], d, of, [M.ev[pos.i]]);
  // Its notes can go on over rests that come after it.
  let free = 0;
  for (const e of M.ev.slice(g[1] + 1)) { if (!isRest(e) || e.tup) break; free += e.len; }
  const list = ungrouped(M.ev.slice(g[0], g[1] + 1), free);
  put(tune, pos.m, s[g[0]], s[g[0]] + inAll(list), list);
  tidy(tune);
  return true;
}
/* Notes as triplets, one after another, each as soon as there are three of some note in it; or null when there's one over. */
function threes(list) {
  const out = [];
  let now = [];
  for (const e of list) {
    now.push(e);
    const unit = now.length > 1 && unitOf(now, [3]);
    if (unit && unit >= Math.min(...now.map((x) => x.d))) { out.push(...grouped(now, [3, 2])); now = []; }
  }
  return now.length ? null : out;
}
/** The notes from one place to another as a group: three eighths are a triplet, and so are a quarter and an eighth; and six eighths
    are two. of: how many in the time of how many, or only how many, for one of those; when that isn't said and they aren't
    triplets, it's of as many as they are, but two or four only where the beat's in threes. False when they can't be one. */
export function gather(tune, a, b, [n, time] = []) {
  const M = tune.measures[a.m], list = M.ev.slice(a.i, b.i + 1), t = starts(M)[a.i];
  if (a.m !== b.m || list.length < 2 || list.some((e) => e.tup || e.full)) return false;
  const twos = compound(tune, a.m) ? [2, 4, 8] : [], alike = list.every((e) => written(e) === written(list[0]));
  let out = n ? null : threes(list);
  if (!out) {
    const many = n || (alike ? [list.length] : [5, 6, 7, 9, 10, 11, 12, 13, 14, 15, ...twos]).find((x) => unitOf(list, [x]) && (Math.log2(x) % 1 || twos.includes(x)));
    const d = many && unitOf(list, [many]), of = [many, time || (d && usual(tune, a.m, many, d))];
    if (!d || !canGroup(of)) return false;
    out = grouped(list, of);
  }
  // It's shorter than they were, or longer.
  const end = t + out.reduce((sum, e) => sum + e.len, 0), left = Math.max(0, t + inAll(list) - end);
  if (end > cap(tune, a.m)) return false;
  put(tune, a.m, t, end + left, [...out, ...restsFor(tune, a.m, phase(tune, a.m) + end, left)]);
  tidy(tune);
  return true;
}
/** Another number of notes in a group, in the same time, if there can be. of: as gather() has it. False when there's no room. */
export function regroup(tune, pos, [n, time]) {
  const M = tune.measures[pos.m], [x, y] = group(M, pos.i), list = M.ev.slice(x, y + 1), size = list.reduce((sum, e) => sum + e.len, 0), was = unitOf(list, ratio(list[0]));
  const by = VALUES.find((d) => size === d * (time || usual(tune, pos.m, n, d))) || was;
  return putGroup(tune, pos.m, starts(M)[x], by, [n, time || usual(tune, pos.m, n, by)], list);
}
/** How many of a note a group of so many is in the time of, when that isn't said: five of them in the time of four; but where
    the beat's in threes, that's what it's in the time of, if they aren't twice as fast. */
export function usual(tune, m, n, d) {
  if (n === 3 || n === 6 || n === 12) return n * 2 / 3;
  if ([2, 4, 8, 16].includes(n)) return n === 2 ? 3 : n * 3 / 4;
  const beat = compound(tune, m) ? [3, 6, 12].find((b) => b * d >= 72) : 0;
  if (beat && n / beat < 2 && n / beat >= 2 / 3) return beat;
  return beat ? (n > 12 ? 12 : n > 6 ? 6 : 3) : n > 16 ? 16 : n > 8 ? 8 : 4;
}

/** Ties a note to the next one, or lets it go. False when the next isn't the same pitch. */
export function tie(tune, pos) {
  const e = at(tune, pos);
  if (e.tie) { delete e.tie; return true; }
  if (isRest(e) || !sameNext(tune, pos)) return false;
  // Two strums are the same whatever notes they were.
  if (strummed(e)) for (const q of chain(tune, next(tune, pos))) at(tune, q).p = e.p.map((x) => ({ ...x }));
  e.tie = true;
  return true;
}

/** How a line or space reads just before a place: the key signature, and any accidental earlier
    in the measure, in either voice of the staff. */
export function readsAs(tune, { m, i }, n) {
  if (onDrums(tune)) return drumNear(n, drumsOn(tune.kit)).a;
  const { whole = tune, v = 0 } = tune, head = headOf(whole, v), now = starts(tune.measures[m])[i];
  let a = keyAlter(keyAt(tune, m), n), last = -1;
  for (const w of whole.lines?.[head]?.voice ? [head, head + 1] : [head]) {
    let t = 0;
    for (const [k, e] of evOf(whole.measures[m], w).entries()) {
      if (w === v ? k >= i : t >= now) break;
      for (const x of e.p) if (x.n === n && t >= last) { a = x.a; last = t; }
      t += e.len;
    }
  }
  return a;
}

/** A note and those it's tied to, which are one to whoever plays it. */
export function chain(tune, pos) {
  const out = [pos];
  for (let q = pos; at(tune, q).tie;) { q = next(tune, q); out.push(q); }
  for (let q = prev(tune, pos); q && at(tune, q).tie; q = prev(tune, q)) out.unshift(q);
  return out;
}
/* Changes a note's pitches, and the notes it's tied to with it. fn: pitches → pitches. */
export function repitch(tune, pos, fn) {
  const p = fn(at(tune, pos).p.map((x) => ({ ...x })));
  if (!p || !p.every((x) => (onDrums(tune) ? x && inKit(x, drumsOn(tune.kit)) : within(tune, x.n) && Math.abs(x.a) <= 2)) || new Set(p.map((x) => x.n)).size < p.length) return false;
  for (const q of chain(tune, pos)) {
    const e = at(tune, q), was = e.p;
    e.p = p.map((x) => ({ ...x }));
    // Each keeps its finger and its string when there's one more, or one fewer.
    for (const k in EACH) if (e[k] && was.length !== p.length) e[k] = p.map((x) => e[k][was.findIndex((y) => y.n === x.n)] || EACH[k]);
  }
  tidy(tune);
  return true;
}
/** Up or down by lines and spaces (7: an octave, which keeps its accidental), or by drums. */
export const move = (tune, pos, by) => repitch(tune, pos, (p) => p.map((x) => (onDrums(tune) ? drumBy(tune, x, by) : { n: x.n + by, a: by % 7 ? readsAs(tune, pos, x.n + by) : x.a })));
/** Sharp (1), flat (-1) or natural (0) on its top note; the same again takes it off. On a drum a sharp is
    the other way it's played, if there is one. */
export const accidental = (tune, pos, a) => repitch(tune, pos, (p) => {
  const x = p.at(-1);
  if (onDrums(tune)) { x.a = a > 0 && !x.a ? 1 : 0; return p; }
  x.a = x.a === a && a ? readsAs(tune, pos, x.n) === a ? 0 : readsAs(tune, pos, x.n) : a;
  return p;
});
/** Another pitch at the same time, or takes it out if it's there. */
export const addPitch = (tune, pos, x) => repitch(tune, pos, (p) => {
  const same = p.findIndex((y) => y.n === x.n);
  if (same < 0) p.push(x); else if (p.length > 1) p.splice(same, 1);
  return p.sort((u, v) => u.n - v.n);
});
/** The letter (0 C .. 6 B) nearest a line or space; or the drum a letter is for, undefined when there's none. */
export function nearest(letter, to, tune = {}) {
  if (onDrums(tune)) return drumsOn(tune.kit).find((x) => x.letter === 'CDEFGAB'[letter])?.n;
  const n = to + ((letter - to % 7 + 10) % 7) - 3, [low, high] = range(tune);
  return n < low ? n + 7 : n > high ? n - 7 : n;
}

/* ---- Measures ---- */

/** An empty measure before measure m (after the last, when m is one more). It doesn't come before
    a pickup or between the halves of a split one. Returns where it went. */
export function addMeasure(tune, m) {
  const to = m === 0 && tune.pickup ? 1 : tune.measures[m]?.cont ? m + 1 : m;
  tune.measures.splice(to, 0, blank(tune, full(tune, to - 1)));
  tidyAll(tune);
  return to;
}
/* What starts with a measure that goes starts with the next one, unless that has its own; and so does the clef each staff
   has changed to in it. */
function handOn(M, N) {
  for (const what of [['sec'], ['sign'], ['nl'], ['time'], ['tempo'], ['key', 'mode']]) if (N[what[0]] === undefined && M[what[0]] !== undefined) for (const k of what) N[k] = M[k];
  const last = new Map((M.clefs || []).map(({ clef, v }) => [v, { t: 0, clef, ...(v ? { v } : {}) }])), has = (v) => N.clefs?.some((x) => !x.t && x.v === v);
  if (M.clefs) putTimed(N, 'clefs', [...(N.clefs || []), ...[...last.values()].filter(({ v }) => !has(v))]);
}
export function deleteMeasure(tune, m) {
  const M = tune.measures[m], N = tune.measures[m + 1];
  if (m === 0) tune.pickup = 0;
  if (N) { delete N.cont; handOn(M, N); }
  tune.measures.splice(m, 1);
  if (!tune.measures.length) grow(tune);
  settle(tune);
  tidyAll(tune);
}
/** The first measure's key, time and tempo are the tune's, and the clefs it begins in its staves'; and a change that's to
    what there was already isn't one. */
export function settle(tune) {
  const [first, ...rest] = tune.measures;
  for (const k of ['key', 'mode', 'time', 'tempo']) if (first[k] !== undefined) { tune[k] = first[k]; delete first[k]; }
  delete first.nl;
  rest.forEach((M, k) => {
    if (M.time && String(M.time) === String(timeAt(tune, k))) delete M.time;
    if (M.key !== undefined && M.key === keyAt(tune, k) && M.mode === modeAt(tune, k)) { delete M.key; delete M.mode; }
    if (M.tempo && M.tempo * beatOf(tune, k + 1) === pace(tune, k)) delete M.tempo;
  });
  // By its first line, the clef each staff is in as it goes along. One that changes where its measure has ended does in the next.
  const now = new Map();
  tune.measures.forEach((M, m) => {
    if (!M.clefs) return;
    const size = cap(tune, m), over = M.clefs.filter((x) => x.t >= size);
    if (over.length && tune.measures[m + 1]) handOn({ clefs: over }, tune.measures[m + 1]);
    putTimed(M, 'clefs', M.clefs.filter(({ t, clef, v = 0 }) => {
      if (t >= size) return false;
      if (!m && !t) setOwn(tune, v, clef);
      const was = now.get(v) || ownClef(tune, v);
      now.set(v, clef);
      return clef !== was;
    }));
  });
}

/** A measure's own length (ticks); the time signature's again when it's the same. */
export function resize(tune, m, len) {
  const M = tune.measures[m], was = cap(tune, m), ph = phase(tune, m);
  if (len < 6 || len === was) return;
  for (const L of every(tune)) {
    const N = L.measures[m];
    if (len > was && !silent(N.ev)) { N.ev.push(...restsFor(tune, m, ph + was, len - was)); continue; }
    put(L, m, len, was, []);
    let t = 0;
    N.ev = N.ev.filter((e) => { t += e.len; return t <= len; });
    if (silent(N.ev)) N.ev = [rest(len)];
  }
  M.chords = M.chords.filter((c) => c.t < len);
  putTexts(M, M.texts?.filter((x) => x.t < len));
  if (len === full(tune, m)) delete M.len; else M.len = len;
  if (M.clefs) settle(tune);
  tidyAll(tune);
}
/** What a measure has at some time in it, on one of its staves: words over it, and changes of clef. */
export const TIMED = ['texts', 'clefs'];
/** Gives a measure some of those (what: which), or none. */
export const putTimed = (M, what, list) => { if (list?.length) M[what] = list.sort((a, b) => a.t - b.t || (a.v || 0) - (b.v || 0)); else delete M[what]; };
export const putTexts = (M, list) => putTimed(M, 'texts', list);

/** The notes before the first full measure: ticks, or 0 for none. */
export function setPickup(tune, len) {
  if (len === tune.pickup) return;
  if (!tune.pickup) tune.measures.unshift(blank(tune, len, true));
  else if (!len) {
    if (isBlank(tune.measures[0]) && tune.measures.length > 1) handOn(tune.measures.shift(), tune.measures[0]);
    else resize(tune, 0, full(tune));
  } else resize(tune, 0, len);
  tune.pickup = len;
  settle(tune);
  tidyAll(tune);
}

/* Is a time in a measure inside a triplet, or another group? */
const inTriplet = (M, t) => { const i = indexAt(M, t), g = group(M, i); return !!g && starts(M)[g[0]] !== t; };
/** Makes something begin at a time in a measure: a note that's held over it goes on from there, tied. */
export function cut(tune, m, t) {
  const M = tune.measures[m], i = indexAt(M, t), from = starts(M)[i], e = M.ev[i];
  if (from === t) return;
  const bits = [[from, t - from], [t, from + e.len - t]].flatMap(([a, len]) => restsFor(tune, m, phase(tune, m) + a, len));
  M.ev.splice(i, 1, ...bits.map((b, k) => ({ ...b, p: e.p.map((x) => ({ ...x })), ...(!isRest(e) && (e.tie || k < bits.length - 1) ? { tie: true } : {}), ...shared(carried(e), !k, k === bits.length - 1) })));
}

/** Splits a measure in two before an event of a line, for a repeat in the middle of it (its repeat
    back and ending stay with the first half), or joins the two halves again. False when it can't. */
export function split(from, { m, i }) {
  const tune = from.whole || from, M = tune.measures[m];
  const first = M.cont ? m - 1 : tune.measures[m + 1]?.cont ? m : -1;
  if (first >= 0) {
    const A = tune.measures[first], la = cap(tune, first), lb = cap(tune, first + 1), [B] = tune.measures.splice(first + 1, 1);
    const join = (a, b) => {
      const list = [[a, la, 0], [b, lb, la]].flatMap(([ev, l, ph]) => (ev.some((e) => !e.full) ? ev : restsFor(tune, first, ph, l)));
      return list.every(isRest) ? [rest(la + lb)] : list;
    };
    A.ev = join(A.ev, B.ev);
    if (A.lines) A.lines = A.lines.map((ev, k) => join(ev, B.lines[k]));
    const late = (x) => ({ ...x, t: x.t + la });
    A.chords.push(...B.chords.map(late));
    for (const what of TIMED) if (B[what]) putTimed(A, what, [...(A[what] || []), ...B[what].map(late)]);
    if (la + lb === full(tune, first)) delete A.len; else A.len = la + lb;
    if (B.re) A.re = true;
    for (const k of ['end', 'sec', 'sign', 'jump', 'dbl']) if (B[k]) A[k] ||= B[k];
    if (B.x && !A.end) A.x = B.x;
    if (tune.measures[first + 1]) handOn({ key: B.key, mode: B.mode, tempo: B.tempo }, tune.measures[first + 1]);
    tidyAll(tune);
    return true;
  }
  const t = starts(from.measures[m])[i], size = cap(tune, m), lines = every(tune);
  if (!t || (m === 0 && tune.pickup) || lines.some((L) => inTriplet(L.measures[m], t))) return false;
  const B = blank(tune, size - t, true), later = (list) => list.filter((x) => x.t >= t).map((x) => ({ ...x, t: x.t - t }));
  B.cont = true;
  B.chords = later(M.chords);
  M.chords = M.chords.filter((c) => c.t < t);
  for (const what of TIMED) if (M[what]) { putTimed(B, what, later(M[what])); putTimed(M, what, M[what].filter((x) => x.t < t)); }
  lines.forEach((L, v) => {
    cut(L, m, t);
    const N = L.measures[m], ev = N.ev.splice(indexAt(N, t));
    if (silent(N.ev)) N.ev = [rest(t)];
    if (silent(ev)) return;
    if (v) B.lines[v - 1] = ev; else B.ev = ev;
  });
  M.len = t;
  tune.measures.splice(m + 1, 0, B);
  return true;
}

/* ---- Repeats and endings ---- */

export function toggleRepeat(tune, m, which) {
  const M = tune.measures[m];
  if (M[which]) delete M[which]; else M[which] = true;
  if (!M.re) delete M.x;
}
/** A repeat back from a measure that's in no ending (they say it themselves), for so many times through in all, or none for once. */
export function setTimes(tune, m, n) {
  const M = tune.measures[m];
  if (M.end) return;
  if (n > 1) M.re = true; else delete M.re;
  if (n > 2) M.x = n; else delete M.x;
}
export const MOST_TIMES = 9;
/** The times through an ending is for: [1, 2, 3] of 123. */
export const timesOf = (end) => [...String(end || '')].map(Number);
/** The measures of all the endings side by side that a measure's in one of. */
export function endings({ measures: M }, m) {
  let a = m, b = m;
  while (M[a - 1]?.end) a--;
  while (M[b + 1]?.end) b++;
  return M.slice(a, b + 1);
}
/** How many times through there are, for a measure that repeats back, or that's in an ending. */
export function timesThrough(tune, m) {
  const M = tune.measures[m];
  return M.end ? Math.max(2, ...endings(tune, m).flatMap((x) => timesOf(x.end))) : M.x || 2;
}
/** Puts a measure in the ending for the nth time through, with any others it's for, or takes it out of that. An ending goes
    back until the last time: it gets the repeat, moved along as it grows. */
export function setEnding(tune, m, n) {
  const M = tune.measures, back = (k) => !!M[k].end && timesOf(M[k].end)[0] < timesThrough(tune, k);
  const all = endings(tune, m), a = M.indexOf(all[0]), was = all.map((x, j) => back(a + j)), list = timesOf(M[m].end);
  const now = list.includes(n) ? list.filter((x) => x !== n) : [...list, n].sort();
  if (now.length) M[m].end = Number(now.join('')); else delete M[m].end;
  all.forEach((x, j) => {
    if (back(a + j) && M[a + j + 1]?.end !== x.end) x.re = true; else if (was[j]) delete x.re;
    if (x.end || !x.re) delete x.x;
  });
}

/* A measure a player counts as short because the pickup makes up for it (before a repeat, at an
   ending, a D.C. or a Fine, or at the end), or one half of a split one. The rest with their own
   length are crooked, and written with a time signature. */
export function crooked(tune, m) {
  const M = tune.measures[m], N = tune.measures[m + 1];
  if (!M.len || M.cont || N?.cont || (m === 0 && tune.pickup)) return false;
  return !((M.re || M.jump || !N || (M.end && M.end !== N.end)) && M.len + tune.pickup === full(tune, m));
}

/** The time signature that says how long a crooked measure is. */
export function ownTime(tune, m, len = cap(tune, m)) {
  const unit = [timeAt(tune, m)[1], 4, 8, 16, 32].find((u) => len % (4 * Q / u) === 0);
  return [len / (4 * Q / unit), unit];
}

/* Writes a run of events from a place on, over what's there, barred again. Returns the place after.
   What's tied or slurred into the next one isn't yet, along the way, so it's tidied when it's done. */
function pour(tune, pos, stream) {
  for (let k = 0; k < stream.length; k++) {
    const e = stream[k];
    if (groupStarts(e)) {
      let j = k, len = 0;
      do len += stream[j].len; while (stream[j++].tup !== 'e' && j < stream.length);
      const t0 = starts(tune.measures[pos.m])[pos.i];
      if (t0 + len <= cap(tune, pos.m)) {
        put(tune, pos.m, t0, t0 + len, stream.slice(k, j).map((x) => ({ ...x, p: x.p.map((y) => ({ ...y })) })));
        pos = after(tune, { m: pos.m, i: indexAt(tune.measures[pos.m], t0 + len - 1) });
        k = j - 1;
        continue;
      }
      // One that a barline would cut is let go.
      for (const x of ungrouped(stream.slice(k, j))) pos = lay(tune, pos, { d: x.d, dots: x.dots, p: x.p, ...carried(x) }, true).next;
      k = j - 1;
      continue;
    }
    const bits = e.full ? restsFor(tune, pos.m, 0, e.len) : [e];
    for (const b of bits) {
      const w = lay(tune, pos, { d: b.d, dots: b.dots, p: b.p, ...carried(b) }, true);
      if (b.tie) at(tune, prev(tune, w.next)).tie = true;
      pos = w.next;
    }
  }
  return pos;
}

/* The stretch of measures from m that has one key, or time: up to the next with one of its own. A
   pickup goes with what it leads into. */
function reach(tune, m, what) {
  if (m === 1 && tune.pickup) m = 0;
  let to = m + 1;
  while (to < tune.measures.length && tune.measures[to][what] === undefined) to++;
  return [m, to];
}
/** Another time signature, from measure m to the next change of it: the notes stay as long and are
    barred again; repeats stay where a barline still falls. */
export function setTime(tune, time, m = 0) {
  const [from, to] = reach(tune, tune.measures[m].cont ? m - 1 : m, 'time');
  if (String(time) === String(timeAt(tune, from))) return;
  const part = piece(tune, from, to);
  barAgain(part, time);
  tune.measures.splice(from, to - from, ...part.measures);
  if (from) part.measures[0].time = time; else Object.assign(tune, { time, pickup: part.pickup });
  settle(tune);
  tidyAll(tune);
}
/** A barline before an event of a line, with what comes after barred again from there, up to the next change of time signature. What's
    before it stays as it was; or when it's less than a measure from where the tune starts, that's the pickup. Returns the measure it
    starts, or false when it starts one already, or null when it can't: it's inside a triplet. */
export function startHere(from, { m, i }) {
  const tune = from.whole || from, t = starts(from.measures[m])[i], M = tune.measures[m];
  if (!t && !M.cont) return false;
  if (inTriplet(from.measures[m], t)) return null;
  const [, to] = reach(tune, m, 'time'), whole = full(tune, m), first = m === 1 && tune.pickup && tune.pickup + t <= whole ? 0 : m;
  const part = piece(tune, first, to), lead = first < m ? tune.pickup + t : t, total = part.measures.reduce((sum, _, k) => sum + cap(tune, first + k), 0);
  barAgain(part, timeAt(tune, m), lead, !first && lead < whole);
  // Another time signature still comes in when it did.
  const last = part.measures.length - 1, over = part.measures.reduce((sum, _, k) => sum + cap(part, k), 0) - total;
  if (to < tune.measures.length && over > 0) resize(part, last, cap(part, last) - over);
  // A pickup with nothing in it isn't one.
  const none = !first && lead > 0 && isBlank(part.measures[0]);
  if (none && !part.measures[1]) return false;
  if (none) { handOn(...part.measures); part.measures.shift(); part.pickup = 0; }
  tune.measures.splice(first, to - first, ...part.measures);
  if (!first) tune.pickup = part.pickup;
  if (first && M.time) part.measures[0].time = M.time;
  if (t && M.cont) part.measures[0].cont = true;
  settle(tune);
  tidyAll(tune);
  return first + (lead > 0 && !none);
}
/* Some of its measures, as a tune. */
const piece = (tune, from, to) => ({ ...(tune.lines ? { lines: tune.lines } : {}), time: timeAt(tune, from), pickup: from ? 0 : tune.pickup, measures: tune.measures.slice(from, to) });
/* Its measures' events in a row, a note that a barline had cut in two as one again if there's a
   note that long. */
function inARow(measures) {
  const out = [];
  measures.forEach((M) => M.ev.forEach((e, i) => {
    const last = out.at(-1), { slide, marks, ...has } = carried(e), ends = marks?.filter(AT_END) || [], same = { ...having(marks?.filter((x) => !AT_END(x))), ...has };
    const cut = !i && last?.tie && !last.tup && !e.tup && String(last.p.map(midi)) === String(e.p.map(midi)) && JSON.stringify(same) === JSON.stringify(onward(last));
    const v = cut && valueOf(last.len + e.len);
    if (v) out[out.length - 1] = { ...last, ...having([...(last.marks || []), ...ends]), ...v, len: last.len + e.len, tie: e.tie, slide }; else out.push(e);
  }));
  return out;
}
/* What a measure has where it starts, and where it ends. */
const STARTS = ['sec', 'sign', 'nl', 'key', 'mode', 'tempo'], ENDS = ['jump', 'dbl'];
/* All of it in measures of this time signature. lead: how long the first one is, when that's not a whole one; early: it's a pickup, which there's
   only one of when it's shorter than they are. */
function barAgain(tune, time, lead = tune.pickup, early = true) {
  const old = tune.measures, streams = every(tune).map((L) => inARow(L.measures));
  let total = 0;
  const was = old.map((M, m) => ({ M, a: total, b: total += cap(tune, m) }));
  tune.time = time;
  const own = lead === full(tune) || (early && lead > full(tune)) ? 0 : lead;
  tune.pickup = early ? own : 0;
  tune.measures = own ? [blank(tune, own, true)] : [];
  const many = Math.max(1, Math.ceil((total - own) / full(tune)));
  // With nothing in it, it keeps its number of measures.
  const empty = old.every(isBlank);
  for (let k = 0; k < (empty ? old.length - (lead ? 1 : 0) : many); k++) grow(tune);
  if (empty) { old.forEach((M, m) => { for (const k of ['rs', 're', 'x', 'end', 'clefs', ...STARTS, ...ENDS]) if (M[k] !== undefined && tune.measures[m]) tune.measures[m][k] = M[k]; }); settle(tune); return; }
  streams.forEach((stream, v) => pour(line(tune, v), { m: 0, i: 0 }, stream));
  while (tune.measures.length > 1 && tune.measures.length > many + (own ? 1 : 0) && isBlank(tune.measures.at(-1))) tune.measures.pop();
  const lines = every(tune), here = (list, a, b) => list.filter((x) => x.t >= a && x.t < b).map((x) => ({ ...x, t: x.t - a }));
  const [chords, ...timed] = ['chords', ...TIMED].map((what) => was.flatMap(({ M, a }) => (M[what] || []).map((x) => ({ ...x, t: a + x.t }))));
  let t = 0;
  const now = tune.measures.map((M, m) => {
    const a = t, b = t + cap(tune, m);
    M.chords = here(chords, a, b);
    TIMED.forEach((what, k) => putTimed(M, what, here(timed[k], a, b)));
    for (const { measures: { [m]: N } } of lines) {
      if (silent(N.ev)) { N.ev = [rest(cap(tune, m))]; continue; }
      // Rests made anew, to keep to the new beat.
      const s = starts(N), out = [];
      for (let i = 0; i < N.ev.length; i++) {
        const from = i;
        while (i < N.ev.length && isRest(N.ev[i]) && !N.ev[i].tup) i++;
        if (i > from) out.push(...restsFor(tune, m, phase(tune, m) + s[from], (s[i] ?? cap(tune, m)) - s[from]));
        if (N.ev[i]) out.push(N.ev[i]);
      }
      N.ev = out;
    }
    const e = was.find((x) => x.M.end && x.a <= a && x.b > a);
    if (e) M.end = e.M.end;
    t = b;
    return { M, a, b };
  });
  // What was at a barline that's gone is at the next one.
  for (const { M, a, b } of was) {
    const on = now.find((x) => x.a >= a) || now.at(-1), off = now.find((x) => x.b >= b) || now.at(-1);
    for (const k of STARTS) if (M[k] !== undefined) on.M[k] = M[k];
    for (const k of ENDS) if (M[k]) off.M[k] = M[k];
    if (M.rs && on.a === a) on.M.rs = true;
    if (M.re && off.b === b) { off.M.re = true; if (M.x && !off.M.end) off.M.x = M.x; }
  }
}
/** Another tempo from measure m on. */
export function setTempo(tune, tempo, m = 0) {
  const [from] = reach(tune, m, 'tempo');
  (from ? tune.measures[from] : tune).tempo = tempo;
  settle(tune);
}

/* ---- A stretch of a tune: from one place to another, the last one included ---- */

export const before = (p, q) => p.m < q.m || (p.m === q.m && p.i < q.i);
/** From one place to another, whichever comes first, with any triplet at an end whole: [first, last]. */
export function stretch(tune, p, q) {
  const [a, b] = before(q, p) ? [q, p] : [p, q];
  return [{ m: a.m, i: group(tune.measures[a.m], a.i)?.[0] ?? a.i }, { m: b.m, i: group(tune.measures[b.m], b.i)?.[1] ?? b.i }];
}
/** Every place in it. */
export function places(tune, a, b) {
  const out = [];
  for (let q = a; q; q = next(tune, q)) { out.push(q); if (!before(q, b)) break; }
  return out;
}
/** All of a measure. */
export const measureAt = (tune, m) => [{ m, i: 0 }, { m, i: tune.measures[m].ev.length - 1 }];
/** What a measure's called, as they're counted: its number, with a b for the second half of a split one; or Pickup. */
export const barName = (tune, m) => (m === 0 && tune.pickup ? 'Pickup' : `${tune.measures.slice(0, m + 1).filter((M, k) => !M.cont && (k || !tune.pickup)).length}${tune.measures[m].cont ? 'b' : ''}`);
/* A pickup, or half of a measure split in two. */
const half = (tune, m) => (m === 0 && !!tune.pickup) || !!tune.measures[m].cont || !!tune.measures[m + 1]?.cont;
/** Is it whole measures? */
export const isWhole = (tune, a, b) => a.i === 0 && b.i === tune.measures[b.m].ev.length - 1;

/* Its ticks in each of its measures: [{ m, from, to }]. */
function ticks(tune, a, b) {
  const out = [];
  for (let m = a.m; m <= b.m; m++) {
    const M = tune.measures[m], s = starts(M), j = m === b.m ? b.i : M.ev.length - 1;
    out.push({ m, from: s[m === a.m ? a.i : 0], to: s[j] + M.ev[j].len });
  }
  return out;
}

/** It as plain data, to paste: { time, len, ev, chords: [{ t, name }] }, and when it's whole
    measures, bars: each one's { ev, chords, len? }. The chords go with the first line only. */
export function copy(tune, a, b) {
  const ev = [], chords = [], span = ticks(tune, a, b);
  let len = 0;
  for (const { m, from, to } of span) {
    const M = tune.measures[m], s = starts(M);
    M.ev.forEach((e, i) => { if (s[i] >= from && s[i] < to) ev.push(e); });
    M.chords.forEach((c) => { if (c.t >= from && c.t < to) chords.push({ t: len + c.t - from, name: c.name }); });
    len += to - from;
  }
  const with1 = (x) => (tune.whole ? {} : { chords: x });
  const out = structuredClone({ time: timeAt(tune, a.m), len, ev, ...with1(chords) }), lasts = [out.ev.at(-1)];
  if (isWhole(tune, a, b) && !span.some(({ m }) => half(tune, m) || (m > a.m && tune.measures[m].time))) {
    out.bars = structuredClone(tune.measures.slice(a.m, b.m + 1).map((M) => ({ ev: M.ev, ...with1(M.chords), ...(M.len ? { len: M.len } : {}) })));
    lasts.push(out.bars.at(-1).ev.at(-1));
  }
  if (a.i) delete out.ev[0].beam;
  // Nothing reaches out of it into the next note.
  for (const e of lasts) for (const k of ONTO) delete e[k];
  return out;
}

/** Puts a copy at a place, over what's there; whole measures at the start of a measure go over
    whole measures. Notes off this staff's range move by octaves. Returns { a, b, next }: where it is,
    and the place after it. */
export function paste(tune, pos, clip) {
  if (!clip.ev.every((e) => pitches(e).every((x) => (onDrums(tune) ? inKit(x, drumsOn(tune.kit)) : within(tune, x.n))))) {
    clip = structuredClone(clip);
    const list = [...clip.ev, ...(clip.bars || []).flatMap((x) => x.ev)], all = octaves(list.flatMap(pitches), topOf(tune));
    for (const e of list) if (onDrums(tune)) toDrums(e, drumsOn(tune.kit)); else repitched(e, (x) => ({ n: x.n + (all ?? octaves([x], topOf(tune))), a: x.a }));
  }
  const bars = !pos.i && String(clip.time) === String(timeAt(tune, pos.m)) ? clip.bars : null;
  if (bars?.every((x, k) => pos.m + k >= tune.measures.length || !(half(tune, pos.m + k) || (k && tune.measures[pos.m + k].time)))) {
    bars.forEach((x, k) => {
      if (pos.m + k >= tune.measures.length) grow(tune);
      resize(tune.whole || tune, pos.m + k, x.len || full(tune, pos.m));
      const M = tune.measures[pos.m + k];
      M.ev = structuredClone(x.ev);
      if (x.chords && !tune.whole) M.chords = structuredClone(x.chords);
    });
    tidy(tune);
    const b = measureAt(tune, pos.m + bars.length - 1)[1];
    return { a: { m: pos.m, i: 0 }, b, next: after(tune, b) };
  }
  const M = tune.measures[pos.m], i = group(M, pos.i)?.[0] ?? pos.i, from = starts(M)[i];
  const end = pour(tune, { m: pos.m, i }, clip.ev);
  for (let m = pos.m, t = from, done = 0; clip.chords && !tune.whole && done < clip.len; m++, t = 0) {
    const N = tune.measures[m], a = t, was = done, take = Math.min(clip.len - done, cap(tune, m) - t);
    const here = clip.chords.filter((c) => c.t >= was && c.t < was + take).map((c) => ({ t: c.t - was + a, name: c.name }));
    N.chords = [...N.chords.filter((c) => c.t < a || c.t >= a + take), ...here].sort((x, y) => x.t - y.t);
    done += take;
  }
  tidy(tune);
  return { a: { m: pos.m, i: indexAt(M, from) }, b: prev(tune, end), next: end };
}

/** Writes what he has played (dictation.js) from a place on, over what's there; a measure with nothing in it
    is one rest again. */
export function takeDown(tune, pos, ev) {
  const { m: last } = prev(tune, pour(tune, pos, ev));
  for (let m = pos.m; m <= last; m++) if (silent(tune.measures[m].ev)) tune.measures[m].ev = [rest(cap(tune, m))];
  tidy(tune);
}

/** Measures from..to of a tune as a tune by itself, to draw, in the key, time and tempo they're in.
    Both halves of one that's split go along. more: there's music after it, so it doesn't end with a
    final barline. */
export function excerpt(tune, from, to) {
  if (tune.measures[from].cont) from--;
  if (tune.measures[to + 1]?.cont) to++;
  const out = structuredClone(tune);
  delete out.round;
  if (to < lastUsed(tune)) out.more = true;
  Object.assign(out, { key: keyAt(tune, from), mode: modeAt(tune, from), time: timeAt(tune, from), tempo: tempoAt(tune, from), pickup: from ? 0 : tune.pickup });
  for (let v = 0; v < count(tune); v++) if (headOf(tune, v) === v) setOwn(out, v, clefAt(tune, v, from));
  out.measures = out.measures.slice(from, to + 1);
  settle(out);
  for (const L of every(out)) { for (const k of ONTO) delete L.measures.at(-1).ev.at(-1)[k]; tidy(L); }
  return out;
}

/** Puts a whole measure of events in one, in place of what's there: as much of it as there's room for, so a pickup has the end of it. */
export function fillBar(tune, m, events) {
  const ph = phase(tune, m), size = cap(tune, m), t = starts({ ev: events }), was = prev(tune, { m, i: 0 });
  const list = events.filter((e, i) => t[i] >= ph && t[i] + e.len <= ph + size), a = t[events.indexOf(list[0])], b = list.reduce((to, e) => to + e.len, a);
  if (was) delete at(tune, was).tie;
  tune.measures[m].ev = list.length ? [...restsFor(tune, m, ph, a - ph), ...structuredClone(list), ...restsFor(tune, m, b, ph + size - b)] : [rest(size)];
  tidy(tune);
}
/** Empties it: rests as long, and in whole measures no chords or words over it either. Returns where
    it begins. */
export function clear(tune, a, b) {
  const whole = isWhole(tune, a, b);
  let first = null;
  for (const { m, from, to } of ticks(tune, a, b)) {
    const M = tune.measures[m];
    if (whole) M.ev = [rest(cap(tune, m))]; else put(tune, m, from, to, restsFor(tune, m, phase(tune, m) + from, to - from));
    if (whole && !tune.whole) M.chords = [];
    if (whole && M.texts) { const all = tune.whole || tune; putTexts(all.measures[m], M.texts.filter((x) => (x.v || 0) !== headOf(all, tune.v || 0))); }
    if (silent(M.ev)) M.ev = [rest(cap(tune, m))];
    first ??= { m, i: indexAt(M, from) };
  }
  tidy(tune);
  return first;
}

/** Up or down by lines and spaces, sharps and flats kept as they were to the key; or by drums. False
    when it would go off the page. */
export function moveAll(tune, a, b, by) {
  const list = places(tune, a, b).map(({ m, i }) => ({ e: tune.measures[m].ev[i], key: keyAt(tune, m) })).filter(({ e }) => !isRest(e));
  if (onDrums(tune)) {
    if (!list.length || !list.every(({ e }) => pitches(e).every((x) => drumBy(tune, x, by)))) return false;
    for (const { e } of list) repitched(e, (x) => drumBy(tune, x, by));
    tidy(tune);
    return true;
  }
  const fits = fitting(tune);
  if (!list.length || !list.every(({ e }) => pitches(e).every((x) => fits(x.n + by)))) return false;
  for (const { e, key } of list) repitched(e, (x) => { const n = x.n + by, bent = x.a - keyAlter(key, x.n), k = keyAlter(key, n); return { n, a: Math.abs(k + bent) > 2 ? k : k + bent }; });
  tidy(tune);
  return true;
}

/* A note as what's nearest among some drums, each of them once. */
function toDrums(e, drums) {
  repitched(e, (x) => drumNear(x.n, drums));
  e.p = e.p.filter((x, k) => e.p.findIndex((y) => y.n === x.n) === k);
}
/** Another clef for the staff line v is on, from a time in a measure ({ m, t }; the beginning, unless it says) till it next
    changes, or only as far as another (to), where it's in the one it was in there again. The notes in it sound as they did, or
    octaves from that if they'd be off its page. A drum set is all of a staff, and each note's the drum that's nearest; and so are
    hands and feet ('body', which is the drums' clef with a kit). False when nothing fits. */
export function setClef(tune, clef, v = 0, from = { m: 0, t: 0 }, to = null) {
  const kit = clef === 'body' ? clef : null;
  if (kit) clef = 'drums';
  const head = headOf(tune, v), own = head ? tune.lines[head - 1] : tune, had = own.kit, lines = every(tune).filter((L, k) => headOf(tune, k) === head), drums = clef === 'drums', on = head ? { v: head } : {};
  if (drums || ownClef(tune, head) === 'drums') [from, to] = [{ m: 0, t: 0 }, null];
  const after = (p, q) => p.m > q.m || (p.m === q.m && p.t > q.t), mine = (x) => (x.v || 0) === head;
  const end = to || (!drums && tune.measures.flatMap((M, m) => (M.clefs || []).filter(mine).map(({ t }) => ({ m, t }))).find((x) => after(x, from))) || { m: tune.measures.length, t: 0 };
  const inIt = (m, t) => !after(from, { m, t }) && after(end, { m, t });
  const list = lines.flatMap((L) => L.measures.flatMap((M, m) => { const s = starts(M); return M.ev.filter((e, i) => inIt(m, s[i])); })), by = octaves(list.flatMap(pitches), CLEFS[clef].top);
  if (by === undefined) return false;
  const then = tune.measures[end.m] && clefAt(tune, head, end.m, end.t);
  const put = (m, x) => putTimed(tune.measures[m], 'clefs', [...(tune.measures[m].clefs || []).filter((y) => !(mine(y) && y.t === x.t)), { ...x, ...on }]);
  tune.measures.forEach((M, m) => putTimed(M, 'clefs', M.clefs?.filter((x) => !(mine(x) && inIt(m, x.t)))));
  put(from.m, { t: from.t, clef });
  if (then) put(end.m, { t: end.t, clef: then });
  settle(tune);
  if (kit) own.kit = kit; else delete own.kit;
  for (const e of list) if (drums) toDrums(e, drumsOn(kit)); else repitched(e, (x) => ({ n: x.n + by, a: had ? 0 : x.a }));
  if (drums || by) every(tune).filter((L, k) => headOf(tune, k) === head).forEach(tidy);
  return true;
}

/* ---- Another key ---- */

/* The lines with notes a key has to do with. */
const pitched = (tune) => every(tune).filter((L) => !onDrums(L));
/** Another key signature, from measure m to the next change of it: what's written stays on its lines
    and spaces, and reads as the new key does. A note that had its own sharp, flat or natural keeps it. */
export function setKey(tune, key, mode, m = 0) {
  const [from, to] = reach(tune, m, 'key'), was = keyAt(tune, from);
  for (const L of pitched(tune)) for (const M of L.measures.slice(from, to)) for (const e of M.ev) for (const x of pitches(e)) if (x.a === keyAlter(was, x.n)) x.a = keyAlter(key, x.n);
  Object.assign(from ? tune.measures[from] : tune, { key, mode });
  settle(tune);
  tidyAll(tune);
}

/* A pitch or chord letter moved by steps (letters) and semis (semitones), spelled again if that
   takes more than a double sharp or flat. */
export function shift({ n, a }, steps, semis) {
  const to = midi({ n, a }) + semis;
  const [as, ...other] = [0, 1, -1, 2, -2].map((k) => ({ n: n + steps + k, a: to - midi({ n: n + steps + k, a: 0 }) }));
  return Math.abs(as.a) <= 2 ? as : other.sort((x, y) => Math.abs(x.a) - Math.abs(y.a))[0];
}

/** Puts each of a note's pitches on a line or space of its own, from the lowest, where two have landed on one (B flat and B): one's
    spelled another way (A sharp and B). One that can't be, among seven in a row or more, is left out. What the note (e) has for each of
    them, its finger or its string, goes with it. */
export function apart(e) {
  if (e.p.every((x, k) => !k || x.n > e.p[k - 1].n)) return e;
  const all = e.p.map((x, k) => ({ x, k })).filter(({ x }, k) => e.p.findIndex((y) => y.n === x.n && y.a === x.a) === k).sort((u, w) => midi(u.x) - midi(w.x));
  // The best way so far for each line the last one can be on.
  let ways = [{ last: -1, cost: 0, list: [] }];
  for (const { x, k } of all) {
    const best = new Map(), add = (way) => { if (!(best.get(way.last)?.cost <= way.cost)) best.set(way.last, way); };
    for (const { last, cost, list } of ways) {
      add({ last, cost: cost + 100, list });
      for (const by of [0, -1, 1, -2, 2]) {
        const n = x.n + by, a = midi(x) - midi({ n, a: 0 });
        if (n > last && Math.abs(a) <= 2) add({ last: n, cost: cost + a * a + (by ? 0.5 : 0), list: [...list, { k, x: { ...x, n, a } }] });
      }
    }
    ways = [...best.values()];
  }
  const { list } = ways.reduce((a, b) => (b.cost < a.cost ? b : a));
  for (const what of ['fing', 'str', 'on']) if (e[what]) e[what] = list.map(({ k }) => e[what][k] ?? EACH[what]);
  e.p = list.map(({ x }) => x);
  return e;
}

/* The key each measure is in, and the one it will be in when the tune's in another; and steps(m, by), how many
   letters it is to that, going by so many semitones. */
function toKey(tune, key) {
  const keys = tune.measures.map((M, m) => { const was = keyAt(tune, m), to = was === tune.key ? key : was + key - tune.key; return { was, to: to > 7 ? to - 12 : to < -7 ? to + 12 : to }; });
  const letters = keys.map(({ was, to }) => ((4 * (to - was)) % 7 + 7) % 7);
  return { keys, steps: (m, by) => letters[m] + 7 * Math.round((by * 7 / 12 - letters[m]) / 7) };
}
/** The whole tune in another key, chords too, and any keys it changes to: the nearer way, unless only
    the other keeps it near the staff (in treble clef, G3 to G6: a fiddle's). False when neither fits
    on the page. */
export function transpose(tune, key) {
  if (key === tune.key) return true;
  const { steps } = toKey(tune, key), up = ((7 * (key - tune.key)) % 12 + 12) % 12, ways = [up, up - 12].sort((x, y) => Math.abs(x) - Math.abs(y));
  const fits = (by, under, over) => pitched(tune).every((L) => { const [low, high] = range(L); return L.measures.every((M, m) => { const k = steps(m, by); return M.ev.every((e) => pitches(e).every(({ n }) => n + k >= low + under && n + k <= high - over)); }); });
  const by = ways.find((w) => fits(w, 1, 3)) ?? ways.find((w) => fits(w, 0, 0));
  if (by === undefined) return false;
  moveTo(tune, key, by);
  return true;
}
/** The same, by just so many semitones, which have to be the way to that key: 2 or 14 or -10 from C to D. */
export function moveTo(tune, key, by) {
  const { keys, steps } = toKey(tune, key), lines = pitched(tune);
  tune.measures.forEach((M, m) => {
    const k = steps(m, by), { to } = keys[m], mode = modeAt(tune, m);
    for (const L of lines) for (const e of L.measures[m].ev) { repitched(e, (x) => shift(x, k, by)); apart(e); }
    for (const c of M.chords) {
      c.name = c.name.replace(/^([A-G])([#b]?)|\/([A-G])([#b]?)$/g, (all, r, ra, b, ba) => {
        const x = shift({ n: 28 + 'CDEFGAB'.indexOf(r || b), a: { '#': 1, b: -1 }[ra || ba] || 0 }, k, by);
        // Chords are named plainly: Bb, not A#; E, not Fb.
        const plain = Math.abs(x.a) > 1 || 'E#B#FbCb'.includes('CDEFGAB'[x.n % 7] + (x.a > 0 ? '#' : x.a < 0 ? 'b' : ' ')) ? spell(midi(x), to, mode) : x;
        return `${b ? '/' : ''}${'CDEFGAB'[plain.n % 7]}${plain.a > 0 ? '#' : plain.a < 0 ? 'b' : ''}`;
      });
    }
  });
  tune.measures.forEach((M, m) => { if (M.key !== undefined) M.key = keys[m].to; });
  tune.key = key;
  settle(tune);
  tidyAll(tune);
}
/** A semitone (midi) as a key would spell it: in C, C# Eb F# Ab Bb; in A minor G#; in D, F and C natural. */
export function spell(m, key, mode = 'major') {
  // Around the circle of fifths (C 0, G 1, F -1), from what's flatter than the key to what's sharper.
  let q = key - (mode === 'minor' || mode === 'dorian' ? 3 : 4);
  while ((q * 7 - m) % 12) q++;
  const a = Math.floor((q + 1) / 7), k = ((q * 4) % 7 + 7) % 7;
  // A double sharp or flat is plainer as a natural.
  if (Math.abs(a) > 1) return { n: STEP_PC.indexOf(((m % 12) + 12) % 12) + (Math.floor(m / 12) - 1) * 7, a: 0 };
  return { n: k + ((m - a - STEP_PC[k]) / 12 - 1) * 7, a };
}

/* The names of a pitch, from the ones with sharps to the ones with flats: F♯ and G♭. D, G and A have only that one without a double sharp or flat,
   so they have those too. */
function namesOf(x) {
  const all = [-2, -1, 0, 1, 2].map((by) => ({ n: x.n + by, a: midi(x) - midi({ n: x.n + by, a: 0 }) })).filter(({ a }) => Math.abs(a) <= 2), plain = all.filter(({ a }) => Math.abs(a) < 2);
  return plain.length > 1 ? plain : all;
}
/** The same notes by other names, F♯ as G♭: one by the next of those it has; and more than one as the key spells them, then all with sharps,
    then all with flats, but for what's in the key. What they're tied to goes with them. False when there's no other way. */
export function respell(tune, a, b = a) {
  const notes = onDrums(tune) ? [] : places(tune, a, b).filter((q) => !isRest(at(tune, q)) && !strummed(at(tune, q)));
  if (!notes.length) return false;
  const where = new Map(notes.flatMap((q) => chain(tune, q)).map((q) => [at(tune, q), q.m])), all = [...where.keys()], fits = fitting(tune);
  const one = all.length === chain(tune, notes[0]).length && all.every((e) => e.p.length === 1);
  const bent = (sign) => (x, key) => { const names = namesOf(x); return names.find((y) => y.a === keyAlter(key, y.n)) || names.find((y) => !y.a) || names.find((y) => y.a === sign); };
  const ways = one ? namesOf(all[0].p[0]).map((y) => () => y) : [(x, key, mode) => spell(midi(x), key, mode), bent(1), bent(-1)];
  const as = ways.map((way) => all.map((e) => {
    const m = where.get(e), to = structuredClone(e), name = (x) => ({ ...way(x, keyAt(tune, m), modeAt(tune, m)) });
    if (one) to.p = to.p.map(name); else repitched(to, name);
    return apart(to);
  }));
  // The next that isn't how they are now.
  const said = (list) => JSON.stringify(list.map(({ p, grace }) => [p, grace])), now = said(all), k = as.findIndex((list) => said(list) === now);
  const next = as.map((_, j) => as[(k + 1 + j) % as.length]).find((list) => said(list) !== now && list.every((e) => pitches(e).every((x) => fits(x.n))));
  if (!next) return false;
  all.forEach((e, j) => Object.assign(e, next[j]));
  tidy(tune);
  return true;
}

/* ---- Chord symbols ---- */

/* What a chord can be: its MusicXML kind, with what's added to that or changed in it; how it's typed, the first way being how it's
   shown; and its notes, without the ones that players leave out of an 11 or a 13. */
export const KINDS = [
  ['major', ['', 'maj', 'M'], [0, 4, 7]], ['minor', ['m'], [0, 3, 7]],
  ['dominant', ['7'], [0, 4, 7, 10]], ['major-seventh', ['maj7', 'M7'], [0, 4, 7, 11]], ['minor-seventh', ['m7'], [0, 3, 7, 10]],
  ['diminished', ['dim', 'o', '°'], [0, 3, 6]], ['diminished-seventh', ['dim7', 'o7', '°7'], [0, 3, 6, 9]], ['half-diminished', ['m7b5', 'ø'], [0, 3, 6, 10]],
  ['augmented', ['aug', '+'], [0, 4, 8]], ['suspended-fourth', ['sus4', 'sus'], [0, 5, 7]], ['suspended-second', ['sus2'], [0, 2, 7]],
  ['major-sixth', ['6'], [0, 4, 7, 9]], ['minor-sixth', ['m6'], [0, 3, 7, 9]], ['dominant-ninth', ['9'], [0, 4, 7, 10, 14]], ['power', ['5'], [0, 7]],
  ['major 9', ['add9', 'add2', '2'], [0, 4, 7, 14]], ['minor 9', ['madd9', 'madd2'], [0, 3, 7, 14]], ['major 11', ['add11', 'add4'], [0, 4, 7, 17]], ['major-sixth 9', ['6/9', '69'], [0, 4, 7, 9, 14]],
  ['suspended-fourth 7', ['7sus4', '7sus', 'sus7'], [0, 5, 7, 10]], ['suspended-fourth 7 9', ['9sus4', '9sus', 'sus9'], [0, 5, 7, 10, 14]],
  ['major-ninth', ['maj9', 'M9'], [0, 4, 7, 11, 14]], ['minor-ninth', ['m9'], [0, 3, 7, 10, 14]], ['major-minor', ['m(maj7)', 'mmaj7', 'mM7'], [0, 3, 7, 11]], ['augmented-seventh', ['aug7', '+7', '7+', '7#5'], [0, 4, 8, 10]],
  ['dominant-11th', ['11'], [0, 7, 10, 14, 17]], ['major-11th', ['maj11', 'M11'], [0, 4, 7, 11, 17]], ['minor-11th', ['m11'], [0, 3, 7, 10, 17]], ['dominant-13th', ['13'], [0, 4, 7, 10, 21]], ['major-13th', ['maj13', 'M13'], [0, 4, 7, 11, 21]], ['minor-13th', ['m13'], [0, 3, 7, 10, 21]],
  ['dominant b5', ['7b5'], [0, 4, 6, 10]], ['dominant b9', ['7b9'], [0, 4, 7, 10, 13]], ['dominant #9', ['7#9'], [0, 4, 7, 10, 15]], ['dominant #11', ['7#11'], [0, 4, 7, 10, 18]], ['major-seventh #11', ['maj7#11', 'M7#11'], [0, 4, 7, 11, 18]],
];
/* What's after a chord's root as one of the ways above, however he puts it: Major7, MA7 and Δ are maj7, Min7 is m7, 7(♭9) and 7-9 are 7b9. */
const typed = (kind) => kind.replace(/[(),]/g, '').replace(/♭/g, 'b').replace(/♯/g, '#').replace(/º/g, '°').replace(/[Øø]7?/, 'ø').replace(/^-/, 'm').replace(/[Δ△](\d*)/, (_, n) => `maj${n || 7}`).replace(/^(minor|min|mi)(?=maj|ma\d|M|add|b|#|\d|$)/i, 'm').replace(/^(m?)(major|maj|ma)(?=add|b|#|\d|$)/i, '$1maj')
  .replace(/^(m?)maj(?=add)/, '$1').replace(/^dom(?=\d)/i, '').replace(/^(?:dim|aug|sus|add)/i, (x) => x.toLowerCase()).replace(/(\d)-(?=\d)/g, '$1b').replace(/(\d)\+(?=\d)/g, '$1#').replace(/^4$/, 'sus4').replace(/^m7-5$/, 'm7b5');
/** What's over the music where there's no chord: nobody plays one from there till the next. It's written as they are, and typed any way people have it. */
export const NONE = 'N.C.';
/** A chord's root, or what's under it, as a semitone: 0 C .. 11 B. */
export const pcOf = ({ step, alter }) => (STEP_PC['CDEFGAB'.indexOf(step)] + alter + 12) % 12;
/** A chord as typed ("d", "Bbm7", "D/F#") → { name, root, kind, bass }, or null. For no chord (NONE), kind is 'none' and there's no root. */
export function chordOf(text) {
  if (/^(?:n\.?c\.?|nochord|none|tacet)$/i.test(String(text).replace(/\s+/g, ''))) return { name: NONE, root: null, kind: 'none', bass: null };
  const m = /^([A-Ga-g])([#♯b♭]?)(6\/9|[^/]*)(?:\/([A-Ga-g])([#♯b♭]?))?$/.exec(String(text).trim().replace(/\s+/g, ''));
  if (!m) return null;
  const alter = (s) => (s ? /[#♯]/.test(s) ? 1 : -1 : 0), its = typed(m[3]);
  const kind = KINDS.find(([, ways]) => ways.includes(its));
  if (!kind) return null;
  const root = { step: m[1].toUpperCase(), alter: alter(m[2]) };
  const bass = m[4] ? { step: m[4].toUpperCase(), alter: alter(m[5]) } : null;
  const say = (x) => x.step + (x.alter > 0 ? '#' : x.alter < 0 ? 'b' : '');
  return { name: say(root) + kind[1][0] + (bass ? `/${say(bass)}` : ''), root, kind: kind[0], bass };
}
/** Puts a chord at a time (ticks) in a measure ('' takes it off). False when it isn't one. */
export function setChord(tune, { m, t }, text) {
  const M = tune.measures[m], c = text.trim() ? chordOf(text) : null;
  if (text.trim() && !c) return false;
  M.chords = M.chords.filter((x) => x.t !== t);
  if (c) M.chords.push({ t, name: c.name });
  M.chords.sort((a, b) => a.t - b.t);
  return true;
}
export const chordAt = (tune, { m, t }) => tune.measures[m].chords.find((c) => c.t === t)?.name || '';
/** The chord a measure starts with: its own there, or the last one before it. */
export function chordOn(tune, m) {
  const own = chordAt(tune, { m, t: 0 });
  for (let k = m - 1; !own && k >= 0; k--) if (tune.measures[k].chords.length) return tune.measures[k].chords.at(-1).name;
  return own;
}
/** The beat after a time in a measure, for the next chord (null at the end of the tune). */
export function nextBeat(tune, { m, t }) {
  const beat = beatOf(tune, m), ph = phase(tune, m), to = (Math.floor((t + ph) / beat) + 1) * beat - ph;
  if (to < cap(tune, m)) return { m, t: to };
  return m + 1 < tune.measures.length ? { m: m + 1, t: 0 } : null;
}
